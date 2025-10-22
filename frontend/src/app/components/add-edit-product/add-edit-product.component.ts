import { Component, OnInit } from '@angular/core';
import { RouterLink, Router, ActivatedRoute } from "@angular/router"; 
import { FormGroup, FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms'
import { Product } from '../../interfaces/product';
import { CommonModule } from '@angular/common';
import { ProductService } from '../../services/product.service';
import { ProgressBarComponent } from "../../shared/progress-bar/progress-bar.component";
import { ToastrService } from 'ngx-toastr';
import { RouterModule } from '@angular/router'; 

@Component({
 selector: 'app-add-edit-product',
 imports: [RouterLink, ReactiveFormsModule, CommonModule, ProgressBarComponent], 
 standalone: true, 
 templateUrl: './add-edit-product.component.html',
 styleUrl: './add-edit-product.component.css'
})
export class AddEditProductComponent implements OnInit {
  form: FormGroup;
  loading: boolean = false;
  id: number;
  operacion: string = 'Agregar ';

  constructor(
    private fb: FormBuilder, 
    private _productService: ProductService, 
    private router: Router, 
    private toastr: ToastrService, 
    private aRouter: ActivatedRoute
  ) {
    this.form = this.fb.group({
    name:['',Validators.required],
    description:['',Validators.required],
    price:[null,Validators.required],
    stock:[null,Validators.required],
  })
  this.id = Number(aRouter.snapshot.paramMap.get('id'));
  }

  ngOnInit(): void {
    if (this.id !== 0) { // Changed == to !== (good practice)
    this.operacion = 'Editar ';
    this.getProduct(this.id);
    }
  }

  getProduct(id: number) {
    this.loading = true;
    this._productService.getProduct(id).subscribe({next: (data: Product) => {
        this.loading = false;
        this.form.setValue({
            name: data.nombre,
            description: data.descripcion,
            price: data.price,
            stock: data.stock
        });
    }, error: (err) => {
    this.loading = false;
    console.error('Error fetching product:', err);
    this.toastr.error('No se pudo cargar el producto', 'Error de Carga');
    }
    });
 }

 addProduct() {
  const product: Product = {
    nombre: this.form.value.name,
    descripcion: this.form.value.description,
    price: this.form.value.price,
    stock: this.form.value.stock
  }
  this.loading = true;

  if (this.id !== 0) {
  // EDITAR
  product.id = this.id;
  this._productService.updateProduct(this.id, product).subscribe({
  next: () => {
    this.toastr.info(`El producto ${product.nombre} fue actualizado con exito`, 'Producto actualizado');
    this.loading = false;
    this.router.navigate(['/']);
  },
  error: (err) => {
    this.loading = false;
    console.error('Error updating product:', err);
    this.toastr.error('Error al actualizar el producto', 'Error');
  }
   });

  } else {
  // AGREGAR
  this._productService.saveProduct(product).subscribe({
  next: () => {
    this.toastr.success(`El producto ${product.nombre} fue registrado con exito`, 'Producto registrado');
    this.loading = false;
    this.router.navigate(['/']);
  },
  error: (err) => {
    this.loading = false;
    console.error('Error saving product:', err);
    this.toastr.error('Error al registrar el producto', 'Error');
  }});
  }
  }
}