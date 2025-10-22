import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Product } from '../interfaces/product';
@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private appUrl : string;
  private apiUrl : string;
  constructor(private http: HttpClient) { 
    this.apiUrl = environment.endpoint;
    this.appUrl = 'api/productos/';
  }
  getListProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.apiUrl}${this.appUrl}`);
  }
  deleteProduct(id:number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}${this.appUrl}${id}`);
  } 
  saveProduct(product: Product): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}${this.appUrl}`, product);
  }
  getProduct(id: number): Observable<Product> {
    return this.http.get<Product>(`${this.apiUrl}${this.appUrl}${id}`)
  }
  updateProduct(id: number, product: Product): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}${this.appUrl}${id}`, product);
  }
}
